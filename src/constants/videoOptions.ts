// Shared constants for video and audio options used across the application

export interface AudioOption {
  id: string;
  name: string;
  url: string;
}

export interface VideoOption {
  id: string;
  name: string;
  image: string;
  aspectRatio: string;
  dimensions: string;
}

export const AVAILABLE_AUDIO_OPTIONS: AudioOption[] = [
  { id: 'fallen_down', name: 'Fallen Down', url: '/fallen_down.mp3' },
  { id: 'simple_pleasantries', name: 'Simple Pleasantries', url: '/simple_pleasantries.mp3' },
  { id: 'silence', name: 'Silence (No Music)', url: '' },
];

export const AVAILABLE_VIDEO_OPTIONS: VideoOption[] = [
  { id: 'minecraft', name: 'Minecraft Parkour', image: '/minecraft.png', aspectRatio: '9/16', dimensions: '1080x1920' },
]; 