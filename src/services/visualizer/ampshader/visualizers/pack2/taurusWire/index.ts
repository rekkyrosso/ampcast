import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const taurusWire: ShaderToyData = {
    id: '3tVBDW',
    name: 'Taurus Wire by Patate1er',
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

export default taurusWire;
