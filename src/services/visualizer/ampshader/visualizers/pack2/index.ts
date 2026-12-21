import {AmpShaderVisualizer} from 'types/Visualizer';
import {ShaderToyData} from 'services/visualizer/ampshader/types';
import audioMandala from './audioMandala';
import audiophileCampfire from './audiophileCampfire';
import audioOrbs from './audioOrbs';
import audioReactiveMagicalOrb4 from './audioReactiveMagicalOrb4';
import breakthroughChrysanthemum from './breakthroughChrysanthemum';
import circuits from './circuits';
import coralParty from './coralParty';
import dancingHorizon from './dancingHorizon';
import disco2000 from './disco2000';
import gemmariumByJae from './gemmariumByJae';
import halodromeMusicVisualizer from './halodromeMusicVisualizer';
import hive_Spectrum from './hive_Spectrum';
import hyperlepsy from './hyperlepsy';
import neonGlassBouquet from './neonGlassBouquet';
import retroWaves from './retroWaves';
import ringOfFireMusicVisualizer from './ringOfFireMusicVisualizer';
import russianRoulette from './russianRoulette';
import seifertGlint from './seifertGlint';
import solarDance from './solarDance';
import speakerVisualizer from './speakerVisualizer';
import spectralizer from './spectralizer';
import synapticDrive from './synapticDrive';
import synthScopeV2 from './synthScopeV2';

const data: ShaderToyData[] = [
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
