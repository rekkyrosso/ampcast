import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const glowBlockRoll: ShaderToyData = {
    id: 'scd3Rn',
    name: 'Glow Block Roll (Audio) by ArthurTent',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
    },
};

export default glowBlockRoll;
