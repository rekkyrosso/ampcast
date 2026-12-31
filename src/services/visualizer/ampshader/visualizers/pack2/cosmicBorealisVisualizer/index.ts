import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import buffer_d from './buffer_d.frag';
import image from './image.frag';

const cosmicBorealisVisualizer: ShaderToyData = {
    id: 'w3S3zt',
    name: 'Cosmic Borealis visualizer by orblivius',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
        },
        BufferD: {
            code: buffer_d,
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
            iChannel1: 'BufferD',
        },
    },
};

export default cosmicBorealisVisualizer;
