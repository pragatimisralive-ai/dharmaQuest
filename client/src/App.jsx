import { useState, useEffect, useRef } from 'react';
import { socket } from './socket';

import { soundManager } from './sounds';
import { wisdomManager, WISDOM_FRAGMENTS } from './wisdom';
import ParallaxBackground from './ParallaxBackground';
import DivineElements from './DivineElements';
import { motion, AnimatePresence } from 'framer-motion';

// --- Background Assets ---
const BACKGROUNDS = {
  default: "https://images.unsplash.com/photo-1542892972-bad7c8f9da08?q=80&w=1920&auto=format&fit=crop", // Mystic texture
  war: "https://images.unsplash.com/photo-1598555827376-79177a6797f2?q=80&w=1920&auto=format&fit=crop", // Battle
  forest: "https://images.unsplash.com/photo-1511497584788-876760111969?q=80&w=1920&auto=format&fit=crop", // Forest
  cosmic: "https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?q=80&w=1920&auto=format&fit=crop", // Stars
  palace: "https://images.unsplash.com/photo-1599831168925-88f58315184c?q=80&w=1920&auto=format&fit=crop", // Architecture
  water: "https://images.unsplash.com/photo-1468581264429-2548ef9eb732?q=80&w=1920&auto=format&fit=crop", // Ocean/River
  fire: "https://images.unsplash.com/photo-1542283926-444f2d2b5133?q=80&w=1920&auto=format&fit=crop" // Fire
};

const getBackground = (text) => {
  if (!text) return BACKGROUNDS.default;
  const t = text.toLowerCase();
  if (t.includes('war') || t.includes('battle') || t.includes('weapon') || t.includes('arrow') || t.includes('kill')) return BACKGROUNDS.war;
  if (t.includes('forest') || t.includes('tree') || t.includes('van') || t.includes('deer')) return BACKGROUNDS.forest;
  if (t.includes('star') || t.includes('sky') || t.includes('planet') || t.includes('moon') || t.includes('god') || t.includes('vishnu')) return BACKGROUNDS.cosmic;
  if (t.includes('king') || t.includes('queen') || t.includes('palace') || t.includes('throne')) return BACKGROUNDS.palace;
  if (t.includes('river') || t.includes('ocean') || t.includes('sea') || t.includes('water')) return BACKGROUNDS.water;
  if (t.includes('fire') || t.includes('agni') || t.includes('burn')) return BACKGROUNDS.fire;
  return BACKGROUNDS.default;
};

// --- Animations ---
const pageVariants = {
  initial: { opacity: 0, scale: 0.95, filter: "blur(10px)" },
  in: { opacity: 1, scale: 1, filter: "blur(0px)" },
  out: { opacity: 0, scale: 1.05, filter: "blur(10px)" }
};

const pageTransition = {
  type: "tween",
  ease: "anticipate",
  duration: 0.6
};

function App() {
  const [gameState, setGameState] = useState('home');
  const [room, setRoom] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [error, setError] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [timer, setTimer] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);

  const [message, setMessage] = useState(null);
  const [streak, setStreak] = useState(0);
  const [answerStatus, setAnswerStatus] = useState(null); // 'correct' | 'wrong'

  // Audio State
  const [isMuted, setIsMuted] = useState(true);
  const audioRef = useRef(null);
  const [audioStatus, setAudioStatus] = useState('Silent');
  const [bgImage, setBgImage] = useState(BACKGROUNDS.default);

  // Wisdom State
  const [wisdomToast, setWisdomToast] = useState(null);
  const [showCollection, setShowCollection] = useState(false);

  const initAndPlayAudio = () => {
    if (!audioRef.current) {
      setAudioStatus('Loading...');
      // "Indian Meditation" - Flute & Drone (Royalty Free / Pixabay)
      // This has a strong mythological/ancient vibe.
      audioRef.current = new Audio('https://cdn.pixabay.com/audio/2022/08/02/audio_884fe92c21.mp3');
      audioRef.current.loop = true;
      audioRef.current.volume = 0.6;

      audioRef.current.addEventListener('canplaythrough', () => {
        console.log("Audio loaded");
        if (!isMuted) {
          audioRef.current.play()
            .then(() => setAudioStatus('Playing'))
            .catch(e => {
              console.error(e);
              setAudioStatus('Block: ' + e.message);
            });
        }
      });

      audioRef.current.addEventListener('error', (e) => {
        console.error("Audio Error", e);
        setAudioStatus('Error Loading');
      });
    }

    // Unmute simpler sound manager
    soundManager.setMute(false);

    setIsMuted(false);
    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.play()
          .then(() => setAudioStatus('Playing'))
          .catch(e => setAudioStatus('Block: ' + e.message));
      }
    }, 100);
  };

  const toggleMute = () => {
    if (isMuted) {
      initAndPlayAudio();
    } else {
      setIsMuted(true);
      soundManager.setMute(true);
      if (audioRef.current) {
        audioRef.current.pause();
        setAudioStatus('Paused');
      }
    }
  };

  useEffect(() => {
    if (currentQuestion) {
      setBgImage(getBackground(currentQuestion.text));
    } else {
      setBgImage(BACKGROUNDS.default);
    }
  }, [currentQuestion]);

  const [isConnected, setIsConnected] = useState(socket.connected);

  useEffect(() => {
    function onConnect() { setIsConnected(true); }
    function onDisconnect() { setIsConnected(false); }

    function onRoomCreated(roomData) { setRoom(roomData); setGameState('lobby'); setError(''); }
    function onRoomJoined(roomData) { setRoom(roomData); setGameState('lobby'); setError(''); }
    function onRoomUpdated(roomData) { setRoom(roomData); }
    function onPlayerJoined(players) { setRoom((prev) => prev ? { ...prev, players } : null); }
    function onGameStarted() { setGameState('playing'); setMessage(null); setLeaderboard([]); setStreak(0); }
    function onNewQuestion(question) {
      setCurrentQuestion(question);
      setSelectedOption(null);
      setTimer(question.timeLimit);
      setAnswerStatus(null);
      soundManager.play('tick'); // Start tick sound? maybe loop it later
    }
    function onGameOver({ leaderboard, message }) { setLeaderboard(leaderboard); setGameState('finished'); if (message) setMessage(message); }
    function onError(msg) { setError(msg); setTimeout(() => setError(''), 3000); }

    function onAnswerResult({ valid }) {
      if (valid) {
        soundManager.play('correct');
        setStreak(prev => prev + 1);
        setAnswerStatus('correct');

        // Try unlock wisdom
        const newWisdom = wisdomManager.tryUnlockFragment();
        if (newWisdom) {
          setWisdomToast(newWisdom);
          setTimeout(() => setWisdomToast(null), 5000);
          soundManager.play('win'); // Optional extra sound
        }
      } else {
        soundManager.play('wrong');
        setStreak(0);
        setAnswerStatus('wrong');
      }
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room_created', onRoomCreated);
    socket.on('room_joined', onRoomJoined);
    socket.on('room_updated', onRoomUpdated);
    socket.on('player_joined', onPlayerJoined);
    socket.on('game_started', onGameStarted);
    socket.on('new_question', onNewQuestion);
    socket.on('game_over', onGameOver);
    socket.on('error', onError);
    socket.on('answer_result', onAnswerResult);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room_created', onRoomCreated);
      socket.off('room_joined', onRoomJoined);
      socket.off('room_updated', onRoomUpdated);
      socket.off('player_joined', onPlayerJoined);
      socket.off('game_started', onGameStarted);
      socket.off('new_question', onNewQuestion);
      socket.off('game_over', onGameOver);
      socket.off('error', onError);
      socket.off('answer_result', onAnswerResult);

      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  // Time Limit Timer
  useEffect(() => {
    if (gameState === 'playing' && timer > 0) {
      const interval = setInterval(() => setTimer((t) => t - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [gameState, timer]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {/* Dynamic Background */}
      <ParallaxBackground bgImage={bgImage} intensity={1} />
      <div className="overlay-layer" />
      <DivineParticles />
      <DivineElements />

      {/* Divine HUD (Totems) */}
      <div className="divine-hud">
        {['🔱', '🕉️', '⚖️', '🔥', '🌀'].map((totem, idx) => (
          <div key={idx} className={`totem-slot ${streak > idx ? 'active' : ''}`}>
            {totem}
            <span className="totem-label">Level {idx + 1} Aura</span>
          </div>
        ))}
      </div>

      {/* Wisdom Components */}
      <button
        style={{ position: 'fixed', bottom: 20, left: 20, zIndex: 90, borderRadius: '50%', width: '50px', height: '50px', padding: 0, fontSize: '1.5rem', background: 'rgba(0,0,0,0.6)', border: '1px solid var(--gold-primary)' }}
        onClick={() => setShowCollection(true)}
      >
        📜
      </button>

      <AnimatePresence>
        {wisdomToast && (
          <motion.div
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 100, opacity: 0 }}
            className="wisdom-toast"
          >
            <h4>✨ Wisdom Unlocked!</h4>
            <div className="wisdom-shimmer" />
            <p style={{ fontSize: '0.8rem', fontStyle: 'italic', margin: 0 }}>"{wisdomToast.title}" added to collection.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {showCollection && (
        <div className="collection-modal-overlay" onClick={() => setShowCollection(false)}>
          <div className="glass-panel" style={{ width: '600px', maxHeight: '80vh' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontFamily: 'Cinzel', color: 'var(--gold-primary)' }}>Ancient Wisdom Collection</h2>
            <p>Collect shards of knowledge by proving your worth.</p>

            <div className="collection-grid">
              {WISDOM_FRAGMENTS.map(f => {
                const isUnlocked = wisdomManager.getCollection().some(c => c.id === f.id);
                return (
                  <div key={f.id} className={`fragment-card ${isUnlocked ? '' : 'locked'}`}>
                    {isUnlocked ? (
                      <>
                        <h5>{f.title}</h5>
                        <p>{f.text}</p>
                      </>
                    ) : (
                      <span>🔒 Locked</span>
                    )}
                  </div>
                );
              })}
            </div>
            <button style={{ marginTop: '20px' }} onClick={() => setShowCollection(false)}>Close</button>
          </div>
        </div>
      )}

      {/* Audio Controls */}
      <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 100, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px' }}>
        <button
          style={{ background: 'rgba(0,0,0,0.5)', color: 'white', backdropFilter: 'blur(4px)' }}
          onClick={toggleMute}
        >
          {isMuted ? '🔇 Play Music' : '🔊 Stop Music'}
        </button>
        <span style={{ fontSize: '0.7rem', color: '#aaa', background: 'rgba(0,0,0,0.8)', padding: '2px 5px', borderRadius: '3px' }}>
          Status: {audioStatus}
        </span>
        <span style={{ fontSize: '0.7rem', color: isConnected ? '#44ff44' : '#ff4444', background: 'rgba(0,0,0,0.8)', padding: '2px 5px', borderRadius: '3px' }}>
          {isConnected ? '● Connected' : '○ Disconnected'}
        </span>
      </div>



      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -50, opacity: 0 }}
            style={{ color: '#ff4444', background: 'rgba(20,0,0,0.9)', padding: '15px 25px', borderRadius: '8px', position: 'fixed', top: 30, left: '50%', x: '-50%', zIndex: 100, border: '1px solid #ff4444' }}>
            ⚠️ {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <AnimatePresence mode="wait">
        {gameState === 'home' && (
          <motion.div key="home" variants={pageVariants} initial="initial" animate="in" exit="out" transition={pageTransition} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <HomePage onBegin={() => setGameState('landing')} />
          </motion.div>
        )}
        {gameState === 'landing' && (
          <motion.div key="landing" variants={pageVariants} initial="initial" animate="in" exit="out" transition={pageTransition} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <Landing setPlayerName={setPlayerName} playerName={playerName} isMuted={isMuted} enableAudio={initAndPlayAudio} />
          </motion.div>
        )}
        {gameState === 'lobby' && (
          <motion.div key="lobby" variants={pageVariants} initial="initial" animate="in" exit="out" transition={pageTransition} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <Lobby room={room} playerName={playerName} />
          </motion.div>
        )}
        {gameState === 'playing' && currentQuestion && (
          <motion.div key="game" variants={pageVariants} initial="initial" animate="in" exit="out" transition={pageTransition} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <Game
              question={currentQuestion}
              timer={timer}
              room={room}
              onSelect={(opt) => {
                if (!selectedOption) {
                  soundManager.play('click');
                  setSelectedOption(opt);
                  socket.emit('submit_answer', { roomId: room.roomId, answer: opt });
                }
              }}
              streak={streak}
              answerStatus={answerStatus}
            />
          </motion.div>
        )}
        {gameState === 'finished' && (
          <motion.div key="finished" variants={pageVariants} initial="initial" animate="in" exit="out" transition={pageTransition} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <Results leaderboard={leaderboard} message={message} room={room} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Landing({ playerName, setPlayerName, isMuted, enableAudio }) {
  const [roomIdInput, setRoomIdInput] = useState('');
  const [questionCount, setQuestionCount] = useState(5);

  const createRoom = () => {
    if (!playerName) return alert('Enter name');
    socket.emit('create_room', { playerName, questionCount });
  };

  const joinRoom = () => {
    if (!playerName || !roomIdInput) return alert('Enter name and room ID');
    socket.emit('join_room', { roomId: roomIdInput.toUpperCase(), playerName });
  };

  return (
    <div className="glass-panel">
      <motion.h1
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.8 }}
        className="landing-title">
        Dharmic Wisdom
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.7 }}
        transition={{ delay: 0.4 }}
        className="landing-subtitle">
        A Journey into Ancient Mythology
      </motion.p>

      <div className="landing-content-inner">
        {/* integrated Audio Button */}
        {isMuted && (
          <div className="audio-enable-wrapper">
            <button
              onClick={enableAudio}
              className="shimmer-btn pulse-btn audio-enable-btn"
            >
              🎵 Click to Enable Sound
            </button>
          </div>
        )}

        <input placeholder="Enter your Name" value={playerName} onChange={e => setPlayerName(e.target.value)} style={{ textAlign: 'center', fontSize: '1.2rem' }} />

        <div className="options-grid" style={{ marginTop: '20px' }}>
          <div className="realm-card">
            <h3 style={{ fontSize: '0.9rem', marginBottom: '15px', color: '#aaa' }}>Create Realm</h3>
            <select value={questionCount} onChange={e => setQuestionCount(e.target.value)} style={{ marginBottom: '15px' }}>
              <option value="5">5 Questions</option>
              <option value="10">10 Questions</option>
              <option value="20">20 Questions</option>
              <option value="50">50 Questions</option>
              <option value="100">100 Questions</option>
              <option value="250">250 Questions</option>
              <option value="500">500 Questions</option>
            </select>
            <button onClick={createRoom} className="shimmer-btn" style={{ width: '100%' }}>Create</button>
          </div>

          <div className="realm-card">
            <h3 style={{ fontSize: '0.9rem', marginBottom: '15px', color: '#aaa' }}>Join Realm</h3>
            <input placeholder="Room ID" value={roomIdInput} onChange={e => setRoomIdInput(e.target.value)} style={{ marginBottom: '15px', textAlign: 'center' }} />
            <button onClick={joinRoom} className="shimmer-btn" style={{ width: '100%', background: 'transparent', border: '1px solid var(--gold-secondary)', color: 'var(--gold-primary)' }}>Join</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Lobby({ room, playerName }) {
  const isHost = room.hostId === socket.id;
  const startGame = () => socket.emit('start_game', { roomId: room.roomId });

  return (
    <div className="glass-panel">
      <h2 style={{ color: '#ccc', fontSize: '1.2rem' }}>Royal Assembly</h2>
      <div style={{ margin: '2rem 0' }}>
        <div className="lobby-room-code">
          {room.roomId}
        </div>
        <p style={{ marginTop: '10px', opacity: 0.6 }}>Share with seekers</p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'center', margin: '30px 0' }}>
        <AnimatePresence>
          {room.players.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ delay: i * 0.1 }}
              style={{ padding: '10px 20px', background: 'rgba(255,255,255,0.1)', borderRadius: '30px', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              {p.id === room.hostId && <span style={{ fontSize: '1.2rem' }}>👑</span>}
              <span style={{ fontWeight: 600 }}>{p.name}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="lobby-actions">
        {isHost ? (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={startGame}
            className="shimmer-btn pulse-btn lobby-start-btn"
          >
            Begin Yajna
          </motion.button>
        ) : (
          <div className="awaiting-host">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }} className="loading-spinner" />
            <span>Awaiting Host...</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Game({ question, timer, room, selectedOption, onSelect, streak, answerStatus }) {
  return (
    <div className={`glass-panel ${answerStatus === 'wrong' ? 'shake-anim' : ''} ${answerStatus === 'correct' ? 'correct-flash' : ''}`} style={{ textAlign: 'left', position: 'relative' }}>
      {streak >= 2 && (
        <div className="streak-container">
          <span className="streak-flame">🔥</span>
          <span>{streak}x</span>
        </div>
      )}
      <div className="game-card-header">
        <span style={{ fontFamily: 'Cinzel', color: 'var(--gold-secondary)' }}>Q {question.number} / {question.total}</span>
        <span style={{ opacity: 0.6 }}>Room: {room.roomId}</span>
      </div>

      <motion.div
        key={question.text}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="game-question-text">
          {question.text}
        </h2>
      </motion.div>

      <div className="options-grid">
        {question.options.map((opt, i) => (
          <motion.button
            key={i}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`option-btn ${selectedOption === opt ? 'selected' : ''}`}
            onClick={() => onSelect(opt)}
            disabled={!!selectedOption}
            whileHover={!selectedOption ? { x: 5, backgroundColor: 'rgba(255,215,0,0.15)' } : {}}
          >
            <span style={{ color: 'var(--gold-secondary)', marginRight: '10px', fontFamily: 'Cinzel' }}>{String.fromCharCode(65 + i)}.</span>
            {opt}
          </motion.button>
        ))}
      </div>

      <div style={{ marginTop: '30px', position: 'relative' }}>
        <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
          <motion.div
            initial={{ width: '100%' }}
            animate={{ width: 0 }}
            transition={{ duration: 10, ease: "linear" }}
            style={{ height: '100%', background: 'linear-gradient(90deg, #FFD700, #FF4500)' }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
          <span style={{ fontSize: '1.5rem', fontFamily: 'Cinzel', color: timer < 4 ? '#ff4444' : 'white' }}>{timer}</span>
        </div>
      </div>
    </div>
  );
}

function Results({ leaderboard, message, room }) {
  const isHost = room.hostId === socket.id;

  const getRankTitle = (index) => {
    if (index === 0) return "Supreme Guru";
    if (index === 1) return "Wise Legend";
    if (index === 2) return "Dharmic Scholar";
    if (index < 5) return "Spiritual Seeker";
    return "Humble Disciple";
  };

  const getRankOneLiner = (index) => {
    const lines = [
      "Your wisdom flows like the Ganges!",
      "A brilliance that outshines the sun.",
      "The ancient scripts sing your praises.",
      "Knowledge is the greatest treasure.",
      "Every step is a new lesson learned.",
      "The journey is just beginning!",
      "Persistence is the path to enlightenment.",
      "Great focus brings great clarity.",
      "Your spirit is strong and bright.",
      "The gods favor your curiosity!"
    ];
    return lines[index % lines.length];
  };

  return (
    <div className="glass-panel">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <h1 className="results-title">
          {message ? 'Victory!' : 'Game Over'}
        </h1>
        {message && <p style={{ fontSize: '1.2rem', marginBottom: '30px' }}>{message}</p>}
      </motion.div>

      <div style={{ margin: '30px 0', maxHeight: '400px', overflowY: 'auto' }}>
        {leaderboard.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            whileHover={{ scale: 1.02, x: 5, backgroundColor: 'rgba(255,255,255,0.1)' }}
            transition={{ delay: i * 0.15 }}
            className={`leaderboard-item ${i === 0 ? 'top-rank' : ''}`}
            style={{
              cursor: 'default',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
              <span style={{ fontSize: '1.8rem', width: '40px', display: 'flex', justifyContent: 'center' }}>
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1.2rem', fontWeight: 700, color: i === 0 ? 'var(--gold-primary)' : 'white' }}>{p.name}</span>
                  <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '1px', background: 'rgba(255,215,0,0.1)', padding: '2px 8px', borderRadius: '4px', color: 'var(--gold-secondary)', border: '1px solid rgba(255,215,0,0.2)' }}>
                    {getRankTitle(i)}
                  </span>
                </div>
                <span style={{ fontSize: '0.8rem', color: '#aaa', fontStyle: 'italic' }}>{getRankOneLiner(i)}</span>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: 'Cinzel', color: 'var(--gold-primary)', fontSize: '1.4rem', fontWeight: 'bold' }}>{p.score}</div>
              <div style={{ fontSize: '0.6rem', color: '#666', textTransform: 'uppercase' }}>Karma</div>
            </div>
          </motion.div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '20px', justifyContent: 'center', marginTop: '30px', flexWrap: 'wrap' }}>
        <button
          onClick={() => {
            const me = leaderboard.find(p => p.id === socket.id);
            const myRank = leaderboard.findIndex(p => p.id === socket.id) + 1;
            const score = me ? me.score : 0;
            const text = `🕉️ I attained ${score} Karma Points and ranked #${myRank} in the Dharmic Wisdom Quiz!\n\nCan you surpass my wisdom? ✨`;
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
          }}
          style={{ background: 'linear-gradient(45deg, #25D366, #128C7E)', color: 'white', border: 'none' }}
        >
          📱 Share Result
        </button>

        <button onClick={() => window.location.reload()} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', color: 'white' }}>
          Leave Realm
        </button>
        {isHost && (
          <button onClick={() => socket.emit('restart_game', { roomId: room.roomId })}>
            Start New Era
          </button>
        )}
      </div>
    </div>
  );
}

// --- Particle System ---
const DivineParticles = () => {
  // Generate random particles
  const particles = Array.from({ length: 30 }).map((_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 4 + 1,
    duration: Math.random() * 10 + 10,
    delay: Math.random() * 5
  }));

  return (
    <div className="particles-container">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ x: `${p.x}vw`, y: '110vh', opacity: 0 }}
          animate={{
            y: '-10vh',
            opacity: [0, 0.8, 0],
            x: [`${p.x}vw`, `${p.x + (Math.random() * 10 - 5)}vw`] // Drift slightly
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: "linear"
          }}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.size,
            background: 'radial-gradient(circle, #FFD700 0%, rgba(255, 69, 0, 0) 70%)',
            borderRadius: '50%',
            filter: 'blur(1px)'
          }}
        />
      ))}
    </div>
  );
};

function HomePage({ onBegin }) {
  return (
    <div className="glass-panel home-panel">
      <motion.div
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1 }}
      >
        <h1 className="home-title">DHARMIC WISDOM</h1>
        <p className="home-subtitle">Deep dive into the Eternal Lore</p>
      </motion.div>

      <div className="home-about-section">
        <p>
          Step into a world where ancient legends come alive. **Dharmic Wisdom** is not just a quiz; it is a pilgrimage through the vast oceans of Indian mythology, from the profound philosophy of the Vedas to the heroic epics of the Ramayana and Mahabharata.
        </p>
      </div>

      <div className="home-features-grid">
        <div className="home-feature-card">
          <span className="feature-icon">🕉️</span>
          <h4>500+ Mysteries</h4>
          <p>Tough questions sourced from obscure Puranic and Vedic texts.</p>
        </div>
        <div className="home-feature-card">
          <span className="feature-icon">📜</span>
          <h4>Wisdom Fragments</h4>
          <p>Collect rare lore snippets as you answer correctly.</p>
        </div>
        <div className="home-feature-card">
          <span className="feature-icon">✨</span>
          <h4>Divine Interactivity</h4>
          <p>Experience the divine through ripples, auras, and shifting realms.</p>
        </div>
      </div>

      <motion.button
        whileHover={{ scale: 1.05, boxShadow: "0 0 20px rgba(255,215,0,0.3)" }}
        whileTap={{ scale: 0.95 }}
        onClick={onBegin}
        className="shimmer-btn pulse-btn begin-voyage-btn"
      >
        Begin Your Voyage
      </motion.button>

      <div className="home-footer">
        <span>Designed for Seekers of Knowledge</span>
      </div>
    </div>
  );
}

export default App;
