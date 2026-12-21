import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const retroWaves: ShaderToyData = {
    id: 'XsGBzK',
    name: 'retro waves by xdaimon',
    opaque: true,
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default retroWaves;
