import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const neonMengerDiscoCube: ShaderToyData = {
    id: 'sfBXDh',
    name: 'neon menger disco cube by ArthurTent',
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

export default neonMengerDiscoCube;
