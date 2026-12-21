import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const hyperlepsy: ShaderToyData = {
    id: '4lB3WV',
    name: 'Hyperlepsy by nimitz',
    opaque: true,
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'texture/rgba-noise-medium?yFlip=false',
            iChannel1: 'BufferA',
        },
    },
};

export default hyperlepsy;
