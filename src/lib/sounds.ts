// Sound effects system with volume control
import { supabase } from '@/integrations/supabase/client';

export interface DynamicSound {
  id: string;
  nome: string;
  emoji: string;
  arquivo_url: string;
  imagem_url?: string | null;
  mensagem?: string | null;
}

// Static fallback sounds (used when DB is empty)
export type SoundEffect = 'money' | 'applause' | 'celebration' | 'bell' | 'coins' | 'tada' | 'jackpot';

export const SOUND_EFFECTS: Record<SoundEffect, { file: string; label: string; emoji: string }> = {
  money: { file: '/sounds/money-notification.mp3', label: 'Dinheiro', emoji: '💰' },
  applause: { file: '/sounds/applause.mp3', label: 'Aplausos', emoji: '👏' },
  celebration: { file: '/sounds/celebration.mp3', label: 'Celebração', emoji: '🎉' },
  bell: { file: '/sounds/bell.mp3', label: 'Sino', emoji: '🔔' },
  coins: { file: '/sounds/coins.mp3', label: 'Moedas', emoji: '🪙' },
  tada: { file: '/sounds/tada.mp3', label: 'Ta-da!', emoji: '✨' },
  jackpot: { file: '/sounds/casino-jackpot.mp3', label: 'Jackpot', emoji: '🎰' },
};

// Fetch dynamic sounds from database
export const fetchSoundsFromDB = async (): Promise<DynamicSound[]> => {
  try {
    // Using any to bypass type checking since the table was just created
    const { data, error } = await (supabase as any)
      .from('sons')
      .select('id, nome, emoji, arquivo_url, imagem_url, mensagem')
      .eq('ativo', true)
      .order('ordem', { ascending: true });

    if (error) throw error;
    return (data as DynamicSound[]) || [];
  } catch (error) {
    console.error('Error fetching sounds from DB:', error);
    return [];
  }
};

// Get volume from localStorage or default to 50%
export const getStoredVolume = (): number => {
  try {
    const stored = localStorage.getItem('sound-volume');
    return stored ? parseFloat(stored) : 0.5;
  } catch {
    return 0.5;
  }
};

// Store volume in localStorage
export const setStoredVolume = (volume: number): void => {
  try {
    localStorage.setItem('sound-volume', volume.toString());
  } catch {
    // Ignore storage errors
  }
};

// Play a specific sound effect with volume control (static sounds)
export const playSound = (effect: SoundEffect, volume?: number): void => {
  try {
    const soundConfig = SOUND_EFFECTS[effect];
    if (!soundConfig) return;

    const audio = new Audio(soundConfig.file);
    audio.volume = volume ?? getStoredVolume();
    audio.play().catch(error => {
      console.log('Audio playback not available:', error);
    });
  } catch (error) {
    console.log('Audio playback not available:', error);
  }
};

// Play a dynamic sound from URL and return audio element for duration tracking
export const playDynamicSound = (url: string, volume?: number): Promise<number> => {
  return new Promise((resolve) => {
    try {
      console.log('Playing dynamic sound:', url, 'volume:', volume);
      const audio = new Audio(url);
      audio.volume = volume ?? getStoredVolume();
      
      audio.addEventListener('loadedmetadata', () => {
        console.log('Audio duration:', audio.duration);
        resolve(audio.duration * 1000); // Return duration in ms
      });
      
      audio.addEventListener('error', (e) => {
        console.error('Audio load error:', e, audio.error);
        resolve(5000); // Default 5s on error
      });
      
      audio.play()
        .then(() => console.log('Audio playing successfully'))
        .catch(error => {
          console.error('Audio playback failed:', error);
          resolve(5000); // Default 5s on error
        });
        
      // Fallback if metadata doesn't load quickly
      setTimeout(() => resolve(5000), 1000);
    } catch (error) {
      console.error('Audio creation error:', error);
      resolve(5000); // Default 5s on error
    }
  });
};

// Celebration sounds - randomly picks one of 6
const CELEBRATION_SOUNDS = [
  '/sounds/yay-1.wav',
  '/sounds/yay-2.wav',
  '/sounds/yay-3.wav',
  '/sounds/mega-win-1.mp3',
  '/sounds/mega-win-2.wav',
  '/sounds/mega-win-3.wav',
];

export const playCelebrationSound = (volume?: number): void => {
  try {
    const randomIndex = Math.floor(Math.random() * CELEBRATION_SOUNDS.length);
    const audio = new Audio(CELEBRATION_SOUNDS[randomIndex]);
    audio.volume = volume ?? getStoredVolume();
    audio.play().catch(error => {
      console.log('Audio playback not available:', error);
    });
  } catch (error) {
    console.log('Audio playback not available:', error);
  }
};

// Legacy function for compatibility - plays the money notification
export const playNotificationSound = (): void => {
  playSound('money');
};

// Alias for consistency
export const playSuccessSound = playNotificationSound;
