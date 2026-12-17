import {AmpShaderVisualizer} from 'types/Visualizer';
import audioMandala from './audioMandala.frag';
import audioMandala_a from './audioMandala_a.frag';
import audioMandala_b from './audioMandala_b.frag';
import audioMandala_c from './audioMandala_c.frag';
import audioMandala_common from './audioMandala_common.frag';
import breakthroughChrysanthemum from './breakthroughChrysanthemum.frag';
import breakthroughChrysanthemum_a from './breakthroughChrysanthemum_a.frag';
import breakthroughChrysanthemum_common from './breakthroughChrysanthemum_common.frag';
import coralParty from './coralParty.frag';
import coralParty_a from './coralParty_a.frag';
import coralParty_b from './coralParty_b.frag';
import dancingHorizon from './dancingHorizon.frag';
import halodromeMusicVisualizer from './halodromeMusicVisualizer.frag';
import halodromeMusicVisualizer_a from './halodromeMusicVisualizer_a.frag';
import halodromeMusicVisualizer_b from './halodromeMusicVisualizer_b.frag';
import halodromeMusicVisualizer_c from './halodromeMusicVisualizer_c.frag';
import halodromeMusicVisualizer_d from './halodromeMusicVisualizer_d.frag';
import halodromeMusicVisualizer_common from './halodromeMusicVisualizer_common.frag';
import retroWaves from './retroWaves.frag';
import retroWaves_a from './retroWaves_a.frag';
import seifertGlint from './seifertGlint.frag';
import seifertGlint_a from './seifertGlint_a.frag';
import speakerVisualizer from './speakerVisualizer.frag';
import speakerVisualizer_a from './speakerVisualizer_a.frag';
import speakerVisualizer_b from './speakerVisualizer_b.frag';
import speakerVisualizer_c from './speakerVisualizer_c.frag';
import speakerVisualizer_common from './speakerVisualizer_common.frag';
import synapticDrive from './synapticDrive.frag';
import synapticDrive_a from './synapticDrive_a.frag';
import synapticDrive_b from './synapticDrive_b.frag';
import synapticDrive_common from './synapticDrive_common.frag';
import synthScopeV2 from './synthScopeV2.frag';
import synthScopeV2_a from './synthScopeV2_a.frag';
import synthScopeV2_common from './synthScopeV2_common.frag';

const presets: AmpShaderVisualizer[] = [
    {
        id: 'XfdGD4',
        name: 'DancingHorizon by steinklo',
        renderPasses: {
            image: {
                code: dancingHorizon,
                iChannel0: 'music',
            },
        },
    },
    {
        id: 'l3dSRf',
        name: 'Halodrome Music Visualizer by orblivius',
        renderPasses: {
            common: halodromeMusicVisualizer_common,
            bufferA: {
                code: halodromeMusicVisualizer_a,
                iChannel0: 'bufferC',
            },
            bufferB: {
                code: halodromeMusicVisualizer_b,
            },
            bufferC: {
                code: halodromeMusicVisualizer_c,
                iChannel1: 'music',
            },
            bufferD: {
                code: halodromeMusicVisualizer_d,
                iChannel0: 'bufferB',
                iChannel1: 'bufferC',
            },
            image: {
                code: halodromeMusicVisualizer,
                iChannel0: 'bufferA',
                iChannel1: 'bufferC',
                iChannel2: 'bufferD',
            },
        },
    },
    {
        id: 'wsdXDN',
        name: 'Speaker visualizer by jaszunio15',
        renderPasses: {
            common: speakerVisualizer_common,
            bufferA: {
                code: speakerVisualizer_a,
                iChannel0: 'bufferA',
                iChannel1: 'music',
            },
            bufferB: {
                code: speakerVisualizer_b,
                iChannel0: 'bufferA',
                iChannel1: 'bufferB',
            },
            bufferC: {
                code: speakerVisualizer_c,
                iChannel0: 'bufferB',
                iChannel1: 'bufferA',
                iChannel2: 'bufferC',
            },
            image: {
                code: speakerVisualizer,
                iChannel0: 'bufferC',
            },
        },
    },
    {
        id: 'NXcSDf',
        name: 'Synaptic Drive ( audio) by dathor',
        renderPasses: {
            common: synapticDrive_common,
            bufferA: {
                code: synapticDrive_a,
                iChannel0: 'bufferB',
            },
            bufferB: {
                code: synapticDrive_b,
                iChannel0: 'music',
            },
            image: {
                code: synapticDrive,
                iChannel0: 'bufferA',
            },
        },
    },
    {
        id: 's3ySzz',
        name: 'Breakthrough Chrysanthemum by OneHung',
        renderPasses: {
            common: breakthroughChrysanthemum_common,
            bufferA: {
                code: breakthroughChrysanthemum_a,
                iChannel0: 'music',
                iChannel1: 'bufferA',
            },
            image: {
                code: breakthroughChrysanthemum,
                iChannel0: 'bufferA',
            },
        },
    },
    {
        id: 'scXBz4',
        name: 'SynthScope V2 by OneHung',
        renderPasses: {
            common: synthScopeV2_common,
            bufferA: {
                code: synthScopeV2_a,
                iChannel0: 'music',
                iChannel1: 'bufferA',
            },
            image: {
                code: synthScopeV2,
                iChannel0: 'bufferA',
            },
        },
    },
    {
        id: '7cXyD2',
        name: 'Audio Mandala by OneHung',
        renderPasses: {
            common: audioMandala_common,
            bufferA: {
                code: audioMandala_a,
                iChannel0: 'music',
                iChannel1: 'bufferA',
            },
            bufferB: {
                code: audioMandala_b,
                iChannel0: 'bufferA',
                iChannel1: 'bufferB',
            },
            bufferC: {
                code: audioMandala_c,
                iChannel0: 'bufferA',
            },
            image: {
                code: audioMandala,
                iChannel0: 'bufferB',
                iChannel1: 'bufferA',
                iChannel2: 'bufferC',
            },
        },
    },
    {
        id: 'f3tXz7',
        name: 'Seifert Glint by OneHung',
        renderPasses: {
            bufferA: {
                code: seifertGlint_a,
                iChannel0: 'music',
            },
            image: {
                code: seifertGlint,
                iChannel0: 'bufferA',
            },
        },
    },
    {
        id: '7f3XWS',
        name: 'Coral Party by ArthurTent',
        renderPasses: {
            bufferA: {
                code: coralParty_a,
                iChannel0: 'music',
            },
            bufferB: {
                code: coralParty_b,
                iChannel0: 'music',
                iChannel1: 'bufferB', // Reads itself apparently.
            },
            image: {
                code: coralParty,
                iChannel0: 'bufferA',
            },
        },
    },
    {
        id: 'XsGBzK',
        name: 'retro waves by xdaimon',
        renderPasses: {
            bufferA: {
                code: retroWaves_a,
                iChannel0: 'music',
            },
            image: {
                code: retroWaves,
                iChannel0: 'bufferA',
            },
        },
    },
].map(({id, ...props}) => ({
    ...props,
    providerId: 'ampshader',
    externalUrl: `https://www.shadertoy.com/view/${id}`,
}));

export default presets;
