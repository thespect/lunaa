// LUNAA Online — Multijugador P2P en tiempo real (2 a 4 jugadores) sin servidor propio
// Usa PeerJS (WebRTC DataChannels) para juego real por internet + BroadcastChannel para pestañas locales.

const PUB_ROOM_ID = 'lunaa-arcade-public-room-v1';

export class OnlineManager {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.peer = null;
    this.isHost = false;
    this.roomCode = '';
    this.myId = '';
    this.mySlot = 0; // 0..3
    this.myName = localStorage.getItem('lunaa_nick') || `P${Math.floor(10 + Math.random() * 89)}`;
    this.conns = new Map(); // peerId -> DataConnection (host mantiene a clientes, cliente mantiene al host)
    this.players = new Map(); // id -> { id, name, slot, game, score, state, ts }
    this.status = 'Desconectado';
    this.connected = false;
    this.roomGame = 'kart';
    this.roomConfig = { players: 4, laps: 3, timeLimit: 0 };
    this.bc = null;
    this.onGameEvent = null;
    this.onRoomGame = null;
    this.onRoomConfig = null;
    this.onMatchStart = null;
    this.lastSend = 0;
  }

  setName(name) {
    const clean = (name || '').trim().slice(0, 12) || 'Jugador';
    this.myName = clean;
    try { localStorage.setItem('lunaa_nick', clean); } catch {}
    if (this.connected) {
      const me = this.players.get(this.myId);
      if (me) me.name = clean;
      this.broadcast({ type: 'hello', id: this.myId, name: clean });
      this.emit();
    }
  }

  async ensurePeerLib() {
    if (window.Peer) return true;
    return new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.async = true;
      s.onload = () => resolve(Boolean(window.Peer));
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  disconnect() {
    this.conns.forEach(c => { try { c.close(); } catch {} });
    this.conns.clear();
    if (this.peer) { try { this.peer.destroy(); } catch {} this.peer = null; }
    if (this.bc) { try { this.bc.close(); } catch {} this.bc = null; }
    this.players.clear();
    this.connected = false;
    this.isHost = false;
    this.roomCode = '';
    this.status = 'Desconectado';
    this.emit();
  }

  // Conectar a sala pública (si no hay host, te conviertes en host automáticamente)
  async joinPublic() {
    this.disconnect();
    this.status = 'Conectando a sala pública…';
    this.emit();
    const ok = await this.ensurePeerLib();
    if (!ok) return this.fallbackLocal('PUBLICA');

    // Intentamos crear el host público; si ya existe (unavailable-id), nos unimos como cliente
    this.tryHostOrJoin(PUB_ROOM_ID, 'PUBLICA');
  }

  // Crear sala privada con código de 4 letras
  async createPrivate() {
    this.disconnect();
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.status = `Creando sala ${code}…`;
    this.emit();
    const ok = await this.ensurePeerLib();
    if (!ok) return this.fallbackLocal(code);
    this.startAsHost(`lunaa-room-${code}`, code);
  }

  // Unirse a sala privada por código
  async joinPrivate(code) {
    const clean = (code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean) return;
    this.disconnect();
    this.status = `Uniéndose a ${clean}…`;
    this.emit();
    const ok = await this.ensurePeerLib();
    if (!ok) return this.fallbackLocal(clean);
    this.joinHost(`lunaa-room-${clean}`, clean);
  }

  tryHostOrJoin(peerId, label) {
    const peer = new window.Peer(peerId, { debug: 0 });
    this.peer = peer;
    peer.on('open', id => {
      this.setupHostPeer(peer, id, label);
    });
    peer.on('error', err => {
      if (err.type === 'unavailable-id') {
        try { peer.destroy(); } catch {}
        this.joinHost(peerId, label);
      } else {
        this.fallbackLocal(label);
      }
    });
  }

  startAsHost(peerId, code) {
    const peer = new window.Peer(peerId, { debug: 0 });
    this.peer = peer;
    peer.on('open', id => this.setupHostPeer(peer, id, code));
    peer.on('error', () => this.fallbackLocal(code));
  }

  setupHostPeer(peer, id, code) {
    this.isHost = true;
    this.myId = id;
    this.mySlot = 0;
    this.roomCode = code;
    this.connected = true;
    this.status = `Host en sala ${code}`;
    this.players.set(id, { id, name: this.myName, slot: 0, game: 'kart', score: 0, state: null, ts: Date.now() });
    this.attachLocalChannel(code);

    peer.on('connection', conn => {
      if (this.players.size >= 4) { conn.on('open', () => { conn.send({ type: 'full' }); setTimeout(() => conn.close(), 150); }); return; }
      this.conns.set(conn.peer, conn);
      conn.on('data', msg => this.handleMessage(msg, conn.peer));
      conn.on('close', () => {
        this.conns.delete(conn.peer);
        this.players.delete(conn.peer);
        this.broadcastRoster();
        this.emit();
      });
    });
    this.emit();
  }

  joinHost(hostPeerId, code) {
    const peer = new window.Peer(undefined, { debug: 0 });
    this.peer = peer;
    peer.on('open', id => {
      this.myId = id;
      this.roomCode = code;
      const conn = peer.connect(hostPeerId, { reliable: false });
      this.conns.set(hostPeerId, conn);
      conn.on('open', () => {
        this.isHost = false;
        this.connected = true;
        this.status = `Conectado a sala ${code}`;
        conn.send({ type: 'hello', id: this.myId, name: this.myName });
        this.attachLocalChannel(code);
        this.emit();
      });
      conn.on('data', msg => this.handleMessage(msg, hostPeerId));
      conn.on('close', () => {
        this.status = 'Host desconectado';
        this.connected = false;
        this.players.clear();
        this.emit();
      });
      conn.on('error', () => this.fallbackLocal(code));
    });
    peer.on('error', () => this.fallbackLocal(code));
  }

  // Fallback / complemento instantáneo entre pestañas del mismo navegador (BroadcastChannel)
  attachLocalChannel(code) {
    if (!('BroadcastChannel' in window)) return;
    if (this.bc) { try { this.bc.close(); } catch {} }
    this.bc = new BroadcastChannel(`lunaa_online_${code}`);
    this.bc.onmessage = ev => {
      const msg = ev.data;
      if (!msg || msg.sender === this.myId) return;
      this.handleMessage(msg, msg.sender);
    };
  }

  fallbackLocal(code) {
    this.isHost = true;
    this.myId = `local-${Math.random().toString(36).slice(2, 7)}`;
    this.mySlot = 0;
    this.roomCode = code;
    this.connected = true;
    this.status = `Sala local ${code} (multi-pestaña)`;
    this.players.set(this.myId, { id: this.myId, name: this.myName, slot: 0, game: 'kart', score: 0, state: null, ts: Date.now() });
    this.attachLocalChannel(code);
    this.broadcast({ type: 'hello', id: this.myId, name: this.myName });
    this.emit();
  }

  assignFreeSlot() {
    const used = new Set([...this.players.values()].map(p => p.slot));
    for (let i = 0; i < 4; i++) if (!used.has(i)) return i;
    return 3;
  }

  handleMessage(msg, fromId) {
    if (!msg || !msg.type) return;
    if (msg.type === 'full') {
      this.status = 'Sala llena (4/4)';
      this.connected = false;
      this.emit();
      return;
    }
    if (msg.type === 'hello') {
      const pid = msg.id || fromId;
      if (!this.players.has(pid)) {
        const slot = this.assignFreeSlot();
        this.players.set(pid, { id: pid, name: msg.name || 'Jugador', slot, game: 'kart', score: 0, state: null, ts: Date.now() });
      } else {
        this.players.get(pid).name = msg.name || this.players.get(pid).name;
      }
      if (this.isHost) this.broadcastRoster();
      this.emit();
      return;
    }
    if (msg.type === 'roster' && Array.isArray(msg.players)) {
      const next = new Map();
      for (const p of msg.players) {
        const prev = this.players.get(p.id);
        next.set(p.id, { ...p, state: prev?.state || p.state || null });
        if (p.id === this.myId) this.mySlot = p.slot;
      }
      this.players = next;
      if (msg.roomGame && msg.roomGame !== this.roomGame) {
        this.roomGame = msg.roomGame;
        this.onRoomGame?.(msg.roomGame);
      }
      if (msg.roomConfig) {
        this.roomConfig = { ...this.roomConfig, ...msg.roomConfig };
        this.onRoomConfig?.(this.roomConfig);
      }
      this.emit();
      return;
    }
    if (msg.type === 'room_game' && msg.gameId) {
      this.roomGame = msg.gameId;
      this.onRoomGame?.(msg.gameId);
      this.emit();
      return;
    }
    if (msg.type === 'room_config' && msg.config) {
      this.roomConfig = { ...this.roomConfig, ...msg.config };
      this.onRoomConfig?.(this.roomConfig);
      this.emit();
      return;
    }
    if (msg.type === 'room_start' && msg.gameId) {
      this.roomGame = msg.gameId;
      if (msg.config) {
        this.roomConfig = { ...this.roomConfig, ...msg.config };
        this.onRoomConfig?.(this.roomConfig);
      }
      this.onMatchStart?.(msg);
      this.emit();
      return;
    }
    if (msg.type === 'state') {
      const p = this.players.get(msg.id);
      if (p) {
        p.game = msg.game;
        p.score = msg.score ?? p.score;
        p.state = msg.state;
        p.ts = Date.now();
      }
      if (this.isHost) this.relayExcept(msg, fromId);
      return;
    }
    if (msg.type === 'event') {
      if (this.onGameEvent) this.onGameEvent(msg);
      if (this.isHost) this.relayExcept(msg, fromId);
    }
  }

  setRoomGame(gameId) {
    this.roomGame = gameId;
    if (this.connected && this.isHost) {
      this.broadcast({ type: 'room_game', gameId });
      this.emit();
    }
  }

  setRoomConfig(cfg) {
    this.roomConfig = { ...this.roomConfig, ...cfg };
    if (this.connected && this.isHost) {
      this.broadcast({ type: 'room_config', config: this.roomConfig });
      this.emit();
    }
  }

  startMatchForAll(gameId, cfg) {
    const g = gameId || this.roomGame || 'kart';
    this.roomGame = g;
    if (cfg) this.roomConfig = { ...this.roomConfig, ...cfg };
    const payload = { type: 'room_start', gameId: g, config: this.roomConfig, seed: Math.floor(Math.random() * 99999) };
    if (this.connected && this.isHost) {
      this.broadcast(payload);
    }
    this.onMatchStart?.(payload);
  }

  broadcastRoster() {
    const list = [...this.players.values()].map(({ id, name, slot, game, score }) => ({ id, name, slot, game, score }));
    this.broadcast({ type: 'roster', players: list, roomGame: this.roomGame, roomConfig: this.roomConfig });
  }

  relayExcept(msg, excludeId) {
    this.conns.forEach((conn, pid) => {
      if (pid !== excludeId && conn.open) { try { conn.send(msg); } catch {} }
    });
  }

  broadcast(msg) {
    const payload = { ...msg, sender: this.myId };
    this.conns.forEach(conn => { if (conn.open) { try { conn.send(payload); } catch {} } });
    if (this.bc) { try { this.bc.postMessage(payload); } catch {} }
  }

  sendGameState(game, score, stateObj) {
    if (!this.connected) return;
    const now = performance.now();
    if (now - this.lastSend < 45) return; // ~22 Hz
    this.lastSend = now;
    const me = this.players.get(this.myId);
    if (me) { me.game = game; me.score = score; me.state = stateObj; me.ts = Date.now(); }
    this.broadcast({ type: 'state', id: this.myId, game, score, state: stateObj });
  }

  sendGameEvent(game, kind, payload = {}) {
    if (!this.connected) return;
    this.broadcast({ type: 'event', id: this.myId, game, kind, payload });
  }

  getRemotePlayers(gameId) {
    const now = Date.now();
    return [...this.players.values()].filter(p => p.id !== this.myId && p.game === gameId && p.state && now - p.ts < 5000);
  }

  getRoster() {
    return [...this.players.values()].sort((a, b) => a.slot - b.slot);
  }

  emit() {
    this.onUpdate?.({
      connected: this.connected,
      isHost: this.isHost,
      roomCode: this.roomCode,
      roomGame: this.roomGame,
      status: this.status,
      mySlot: this.mySlot,
      players: this.getRoster()
    });
  }
}
