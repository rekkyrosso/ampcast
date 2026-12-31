import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const waveformMusic445: ShaderToyData = {
    id: 'wfcGR2',
    name: 'Waveform Music [445] by Xor',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default waveformMusic445;
