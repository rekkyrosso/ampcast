import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const bouncingVectors: ShaderToyData = {
    id: 'w3fcRN',
    name: 'Bouncing Vectors by PAEz',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default bouncingVectors;
