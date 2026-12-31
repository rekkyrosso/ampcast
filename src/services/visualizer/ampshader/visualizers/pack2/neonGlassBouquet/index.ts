import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import cube_a from './cube_a.frag';
import image from './image.frag';

const neonGlassBouquet: ShaderToyData = {
    id: 'NcjcWd',
    name: 'Neon Glass Bouquet by OneHung',
    opaque: true,
    cpuHeavy: true,
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        CubeA: {
            code: cube_a,
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
            iChannel1: 'CubeA',
        },
    },
};

export default neonGlassBouquet;
