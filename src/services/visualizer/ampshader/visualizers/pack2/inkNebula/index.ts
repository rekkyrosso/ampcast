import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const inkNebula: ShaderToyData = {
    id: 'scKGWh',
    name: 'Ink Nebula by OneHung',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel1: 'BufferA',
        },
    },
};

export default inkNebula;
