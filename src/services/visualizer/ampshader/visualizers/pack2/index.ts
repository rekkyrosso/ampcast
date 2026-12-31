import {AmpShaderVisualizer} from 'types/Visualizer';
import {ShaderToyData} from 'services/visualizer/ampshader/types';
import _4DBeats from './4DBeats';
import aaHideAndSeek from './aaHideAndSeek';
import audioMandala from './audioMandala';
import audiophileCampfire from './audiophileCampfire';
import audioOrbs from './audioOrbs';
import audioReactiveBox from './audioReactiveBox';
import audioReactiveMagicalOrb4 from './audioReactiveMagicalOrb4';
import audioSynthOrb from './audioSynthOrb';
import auroraBorealis from './auroraBorealis';
import basicAudioSphere from './basicAudioSphere';
import bouncingVectors from './bouncingVectors';
import breakthroughChrysanthemum from './breakthroughChrysanthemum';
import c0re2 from './c0re2';
import cheesySunset from './cheesySunset';
import circuits from './circuits';
import coralParty from './coralParty';
import cosmicBorealisVisualizer from './cosmicBorealisVisualizer';
import dancingHorizon from './dancingHorizon';
import disco2000 from './disco2000';
import gallifreyanClockCoordinates from './gallifreyanClockCoordinates';
import gemmariumByJae from './gemmariumByJae';
import gildedMirrorForest from './gildedMirrorForest';
import glassDNA from './glassDNA';
import glowBlockRoll from './glowBlockRoll';
import glowest from './glowest';
import halodromeMusicVisualizer from './halodromeMusicVisualizer';
import hequalizer from './hequalizer';
import hive_Spectrum from './hive_Spectrum';
import hyperlepsy from './hyperlepsy';
import inFX1b from './inFX1b';
import inkNebula from './inkNebula';
import itCameToParty from './itCameToParty';
import juliesDunes from './juliesDunes';
import koiMandala from './koiMandala';
import lowFrequencyFlow from './lowFrequencyFlow';
import magFestStationEvent from './magFestStationEvent';
import mirrorOnTheWalls from './mirrorOnTheWalls';
import musicRoom from './musicRoom';
import musicVisScene from './musicVisScene';
import musicVisualBarPro from './musicVisualBarPro';
import neonGlassBouquet from './neonGlassBouquet';
import neonLightsTunnel from './neonLightsTunnel';
import neonMengerDiscoCube from './neonMengerDiscoCube';
import neonMengerDiscoCandyCube from './neonMengerDiscoCandyCube';
import phoenix from './phoenix';
import photOnStage from './photOnStage';
import pixelScreen from './pixelScreen';
import reactive001 from './reactive001';
import retroWaves from './retroWaves';
import ringOfFireMusicVisualizer from './ringOfFireMusicVisualizer';
import roseZoom from './roseZoom';
import russianRoulette from './russianRoulette';
import seifertGlint from './seifertGlint';
import solarDance from './solarDance';
import speakerVisualizer from './speakerVisualizer';
import spectralizer from './spectralizer';
import spectrumDotMatrix from './spectrumDotMatrix';
import synapseAudioVisualizer from './synapseAudioVisualizer';
import synapticDrive from './synapticDrive';
import synthScopeV2 from './synthScopeV2';
import taurusWire from './taurusWire';
import vdjEffectsMod from './vdjEffectsMod';
import waveformMusic445 from './waveformMusic445';

const data: ShaderToyData[] = [
    synapseAudioVisualizer,
    gildedMirrorForest,
    aaHideAndSeek,
    basicAudioSphere,
    spectrumDotMatrix,
    vdjEffectsMod,
    inkNebula,
    mirrorOnTheWalls,
    c0re2,
    neonLightsTunnel,
    waveformMusic445,
    photOnStage,
    magFestStationEvent,
    juliesDunes,
    inFX1b,
    phoenix,
    itCameToParty,
    _4DBeats,
    lowFrequencyFlow,
    audioSynthOrb,
    audioReactiveBox,
    pixelScreen,
    koiMandala,
    musicVisualBarPro,
    reactive001,
    neonMengerDiscoCube,
    roseZoom,
    gallifreyanClockCoordinates,
    musicVisScene,
    cosmicBorealisVisualizer,
    taurusWire,
    hequalizer,
    auroraBorealis,
    cheesySunset,
    glowest,
    musicRoom,
    glowBlockRoll,
    glassDNA,
    neonMengerDiscoCandyCube,
    bouncingVectors,
    gemmariumByJae,
    audiophileCampfire,
    hive_Spectrum,
    ringOfFireMusicVisualizer,
    audioReactiveMagicalOrb4,
    audioOrbs,
    hyperlepsy,
    neonGlassBouquet,
    dancingHorizon,
    halodromeMusicVisualizer,
    speakerVisualizer,
    synapticDrive,
    breakthroughChrysanthemum,
    synthScopeV2,
    audioMandala,
    seifertGlint,
    coralParty,
    retroWaves,
    spectralizer,
    russianRoulette,
    circuits,
    solarDance,
    disco2000,
];

const presets: AmpShaderVisualizer[] = data.map(({id, ...props}) => ({
    ...props,
    providerId: 'ampshader',
    externalUrl: `https://www.shadertoy.com/view/${id}`,
}));

export default presets;
