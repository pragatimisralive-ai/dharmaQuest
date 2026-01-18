// Sound Assets & Manager
// using reliable CDNs or Data URIs for immediate feedback

const SOUNDS = {
    click: 'https://cdn.pixabay.com/audio/2022/03/10/audio_c8c8a73467.mp3', // Soft click
    correct: 'https://cdn.pixabay.com/audio/2021/08/04/audio_0625c153e2.mp3', // Success/Win chime
    wrong: 'https://cdn.pixabay.com/audio/2021/08/09/audio_9ec15e0242.mp3', // Negative/Error
    tick: 'https://cdn.pixabay.com/audio/2022/03/15/audio_27c9df382f.mp3', // Clock tick
    win: 'https://cdn.pixabay.com/audio/2022/03/15/audio_735c0cb686.mp3', // Success fanfare
    lose: 'https://cdn.pixabay.com/audio/2021/08/04/audio_8b59976356.mp3', // Failure drone
};

class SoundManager {
    constructor() {
        this.sounds = {};
        this.muted = false;

        // Preload sounds
        Object.keys(SOUNDS).forEach(key => {
            this.sounds[key] = new Audio(SOUNDS[key]);
            this.sounds[key].volume = 0.5;
        });

        // Special volume adjustments
        if (this.sounds.tick) this.sounds.tick.volume = 0.3;
        if (this.sounds.click) this.sounds.click.volume = 0.4;
    }

    play(name) {
        if (this.muted) return;
        const sound = this.sounds[name];
        if (sound) {
            sound.currentTime = 0;
            sound.play().catch(e => console.warn("Sound play prevented:", e));
        }
    }

    setMute(isMuted) {
        this.muted = isMuted;
    }
}

export const soundManager = new SoundManager();
