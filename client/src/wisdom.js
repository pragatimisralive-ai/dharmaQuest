export const WISDOM_FRAGMENTS = [
    { id: 1, title: "The Cosmic Egg", text: "In the beginning, there was Hiranyagarbha, the golden womb, floating in the cosmic waters." },
    { id: 2, title: "Indra's Net", text: "A metaphor for the universe: an infinite net of jewels, each reflecting all others." },
    { id: 3, title: "The Churning", text: "Gods and Demons united to churn the ocean of milk for Amrita, the nectar of immortality." },
    { id: 4, title: "Samsara", text: "The cycle of death and rebirth to which life in the material world is bound." },
    { id: 5, title: "Dharma", text: "The cosmic order and duty that upholds the universe." },
    { id: 6, title: "Maya", text: "The illusion of the material world that veils the true reality of Brahman." },
    { id: 7, title: "The Third Eye", text: "Shiva destroys ignorance with the fire of his opened third eye." },
    { id: 8, title: "Avatars", text: "Vishnu descends in ten forms to restore balance when chaos prevails." },
    { id: 9, title: "Karma", text: "The universal causal law by which good or bad actions determine the future modes of an individual's existence." },
    { id: 10, title: "Moksha", text: "Liberation from the cycle of birth and death, the ultimate goal of human life." }
];

class WisdomManager {
    constructor() {
        this.storageKey = 'mythos_wisdom_collection';
        this.collection = this.loadCollection();
    }

    loadCollection() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            return stored ? JSON.parse(stored) : [];
        } catch (e) {
            console.warn("Failed to load wisdom:", e);
            return [];
        }
    }

    // Returns new fragment if found, null otherwise
    tryUnlockFragment() {
        // 25% chance to find a fragment
        if (Math.random() > 0.25) return null;

        // Filter unowned fragments
        const unowned = WISDOM_FRAGMENTS.filter(f => !this.collection.includes(f.id));
        if (unowned.length === 0) return null; // All collected

        // Pick random unowned
        const newFragment = unowned[Math.floor(Math.random() * unowned.length)];

        // Save
        this.collection.push(newFragment.id);
        localStorage.setItem(this.storageKey, JSON.stringify(this.collection));

        return newFragment;
    }

    userId() {
        // Simple distinct user ID for local storage if we wanted multi-user locally, but for now global browser
        return 'seeker';
    }

    getCollection() {
        return this.collection.map(id => WISDOM_FRAGMENTS.find(f => f.id === id));
    }

    getProgress() {
        return { current: this.collection.length, total: WISDOM_FRAGMENTS.length };
    }
}

export const wisdomManager = new WisdomManager();
