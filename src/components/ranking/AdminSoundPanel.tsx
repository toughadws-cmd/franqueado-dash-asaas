import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Megaphone, Volume2, Play, Sparkles, ChevronDown, Users, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { 
  playDynamicSound,
  playSound,
  getStoredVolume, 
  setStoredVolume, 
  fetchSoundsFromDB,
  SOUND_EFFECTS, 
  type DynamicSound 
} from '@/lib/sounds';
import { useCelebrationBroadcast, CelebrationEvent } from '@/hooks/useCelebrationBroadcast';
import { fireCelebrationConfetti } from '@/lib/confetti';

interface AdminSoundPanelProps {
  onTriggerCelebration?: (escolas: string[], duration?: number, imageUrl?: string | null, message?: string | null) => void;
}

export function AdminSoundPanel({ onTriggerCelebration }: AdminSoundPanelProps) {
  const { user, isAdmin } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [dynamicSounds, setDynamicSounds] = useState<DynamicSound[]>([]);
  const [selectedSoundId, setSelectedSoundId] = useState<string>('');
  const [volume, setVolume] = useState(getStoredVolume() * 100);
  const [isPlaying, setIsPlaying] = useState(false);

  // Handle celebration events from broadcast
  const handleCelebrationEvent = useCallback(async (event: CelebrationEvent) => {
    // Play sound and get duration
    let audioDuration = event.duration || 5000;
    if (event.soundUrl) {
      audioDuration = await playDynamicSound(event.soundUrl, event.volume);
    } else {
      playSound('money', event.volume);
    }
    
    // Fire confetti
    fireCelebrationConfetti();
    
    // Trigger toast with duration, image and message
    if (onTriggerCelebration) {
      onTriggerCelebration(event.escolas, audioDuration, event.imageUrl, event.message);
    }
  }, [onTriggerCelebration]);

  const { sendCelebration, isConnected, connectedUsers } = useCelebrationBroadcast({
    onCelebration: handleCelebrationEvent,
  });

  // Fetch sounds from database on mount
  useEffect(() => {
    const loadSounds = async () => {
      const sounds = await fetchSoundsFromDB();
      setDynamicSounds(sounds);
      if (sounds.length > 0) {
        setSelectedSoundId(sounds[0].id);
      }
    };
    loadSounds();
  }, []);

  // Don't render if not admin
  if (!user || !isAdmin) return null;

  const handleVolumeChange = (value: number[]) => {
    const newVolume = value[0];
    setVolume(newVolume);
    setStoredVolume(newVolume / 100);
  };

  const getSelectedSound = () => dynamicSounds.find(s => s.id === selectedSoundId);

  const handleTest = () => {
    setIsPlaying(true);
    const selectedSound = getSelectedSound();
    if (selectedSound) {
      playDynamicSound(selectedSound.arquivo_url, volume / 100);
    } else {
      // Fallback to static money sound
      playSound('money', volume / 100);
    }
    setTimeout(() => setIsPlaying(false), 500);
  };

  const handleExecute = async () => {
    setIsPlaying(true);
    
    const selectedSound = getSelectedSound();
    
    // Send celebration to all connected clients via broadcast
    const success = await sendCelebration({
      type: 'celebration',
      soundUrl: selectedSound?.arquivo_url || '/sounds/money-notification.mp3',
      soundName: selectedSound?.nome || 'Celebração',
      volume: volume / 100,
      escolas: ['🎊 Celebração Manual'],
      triggeredBy: user?.email || 'Admin',
      imageUrl: selectedSound?.imagem_url,
      message: selectedSound?.mensagem,
    });

    if (!success) {
      // Fallback: execute locally if broadcast fails
      handleCelebrationEvent({
        type: 'celebration',
        soundUrl: selectedSound?.arquivo_url || '/sounds/money-notification.mp3',
        soundName: selectedSound?.nome || 'Celebração',
        volume: volume / 100,
        escolas: ['🎊 Celebração Manual'],
        triggeredBy: user?.email || 'Admin',
        timestamp: Date.now(),
        imageUrl: selectedSound?.imagem_url,
        message: selectedSound?.mensagem,
      });
    }
    
    setTimeout(() => setIsPlaying(false), 1000);
  };

  // Build options - use dynamic sounds if available, otherwise fallback to static
  const soundOptions = dynamicSounds.length > 0
    ? dynamicSounds.map(sound => ({
        value: sound.id,
        label: `${sound.emoji} ${sound.nome}`,
      }))
    : Object.entries(SOUND_EFFECTS).map(([key, config]) => ({
        value: key,
        label: `${config.emoji} ${config.label}`,
      }));

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      className="fixed bottom-4 right-4 z-50"
    >
      <AnimatePresence mode="wait">
        {!isExpanded ? (
          <motion.div
            key="collapsed"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.2 }}
          >
            <Button
              onClick={() => setIsExpanded(true)}
              size="lg"
              className="h-14 w-14 rounded-full shadow-lg bg-primary hover:bg-primary/90 relative overflow-hidden"
            >
              <motion.div
                animate={{ rotate: [0, -10, 10, -10, 0] }}
                transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 3 }}
              >
                <Megaphone className="h-6 w-6" />
              </motion.div>
              <Badge 
                className="absolute -top-1 -right-1 text-[10px] px-1.5 py-0.5 bg-yellow-500 text-yellow-950"
              >
                ADM
              </Badge>
              {/* Connection indicator */}
              <span className={`absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          >
            <Card className="w-72 shadow-xl border-primary/20 bg-card/95 backdrop-blur-sm">
              <CardHeader className="pb-3 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <Megaphone className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold">Painel de Sons</CardTitle>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-yellow-500/50 text-yellow-600 dark:text-yellow-400">
                          ADMIN
                        </Badge>
                        {/* Connection status */}
                        <div className="flex items-center gap-1">
                          {isConnected ? (
                            <Wifi className="h-3 w-3 text-green-500" />
                          ) : (
                            <WifiOff className="h-3 w-3 text-red-500" />
                          )}
                          {connectedUsers > 0 && (
                            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                              <Users className="h-2.5 w-2.5" />
                              {connectedUsers}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setIsExpanded(false)}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              
              <CardContent className="px-4 pb-4 space-y-4">
                {/* Sound Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Efeito Sonoro
                  </label>
                  <Select 
                    value={selectedSoundId} 
                    onValueChange={setSelectedSoundId}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecione um som" />
                    </SelectTrigger>
                    <SelectContent>
                      {soundOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Volume Control */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">
                      Volume
                    </label>
                    <span className="text-xs text-muted-foreground">
                      {Math.round(volume)}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-muted-foreground" />
                    <Slider
                      value={[volume]}
                      onValueChange={handleVolumeChange}
                      max={100}
                      step={5}
                      className="flex-1"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={handleTest}
                    disabled={isPlaying}
                  >
                    <Play className={`h-4 w-4 mr-1.5 ${isPlaying ? 'animate-pulse' : ''}`} />
                    Testar
                  </Button>
                  <motion.div className="flex-1">
                    <Button
                      size="sm"
                      className="w-full bg-gradient-to-r from-primary to-primary/80"
                      onClick={handleExecute}
                      disabled={isPlaying || !isConnected}
                    >
                      <motion.div
                        className="flex items-center"
                        animate={isPlaying ? { scale: [1, 1.1, 1] } : {}}
                        transition={{ duration: 0.3, repeat: isPlaying ? Infinity : 0 }}
                      >
                        <Sparkles className="h-4 w-4 mr-1.5" />
                        Celebrar!
                      </motion.div>
                    </Button>
                  </motion.div>
                </div>
                
                <p className="text-[10px] text-center text-muted-foreground">
                  {isConnected 
                    ? `Som será enviado para ${connectedUsers} usuário${connectedUsers !== 1 ? 's' : ''} conectado${connectedUsers !== 1 ? 's' : ''} 🎊`
                    : 'Conectando ao canal de celebrações...'}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
