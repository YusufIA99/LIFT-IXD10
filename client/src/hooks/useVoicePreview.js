import { useCallback, useEffect, useRef, useState } from 'react';

export function useVoicePreview(language, page) {
  const [previewVoice, setPreviewVoice] = useState('');
  const [previewAudioSrc, setPreviewAudioSrc] = useState('');
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const previewAudioRef = useRef(null);

  const clearPreview = useCallback(() => {
    setPreviewVoice('');
    setPreviewAudioSrc('');
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.load();
    }
  }, []);

  const playVoicePreview = useCallback(async (selectedVoice) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }

    if (previewVoice === selectedVoice && previewAudioSrc) {
      previewAudioRef.current?.load();
      previewAudioRef.current?.play().catch((error) => {
        console.warn('Preview playback failed:', error);
      });
      return;
    }

    setIsPreviewLoading(true);
    setPreviewVoice(selectedVoice);

    try {
      const response = await fetch('http://localhost:3001/api/voice-preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          voice: selectedVoice,
          language
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to load voice preview');
      }

      if (data.audio) {
        setPreviewAudioSrc(data.audio);
      }
    } catch (error) {
      console.error('Error loading voice preview:', error);
    } finally {
      setIsPreviewLoading(false);
    }
  }, [language, previewAudioSrc, previewVoice]);

  useEffect(() => {
    clearPreview();
  }, [clearPreview, language]);

  useEffect(() => {
    if (previewAudioSrc && previewAudioRef.current) {
      previewAudioRef.current.load();
      previewAudioRef.current.play().catch((error) => {
        console.warn('Preview autoplay failed:', error);
      });
    }
  }, [previewAudioSrc]);

  useEffect(() => {
    if (page !== 1) {
      clearPreview();
    }
  }, [clearPreview, page]);

  return {
    previewAudioRef,
    previewAudioSrc,
    previewVoice,
    isPreviewLoading,
    playVoicePreview,
    clearPreview
  };
}
