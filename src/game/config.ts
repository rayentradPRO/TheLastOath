import Phaser from 'phaser';
import {
  CastleScene,
  MainMenuScene,
  OpeningCinematicScene,
  ChapterBridgeScene,
  ChapterTransitionScene,
  EndingScene,
  ForestScene,
  Chapter3Scene,
} from './scenes';

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  backgroundColor: '#111522',
  pixelArt: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: 960,
    height: 640,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
    },
  },
  scene: [
    MainMenuScene,
    OpeningCinematicScene,
    CastleScene,
    ForestScene,
    Chapter3Scene,
    ChapterBridgeScene,
    ChapterTransitionScene,
    EndingScene,
  ],
};
