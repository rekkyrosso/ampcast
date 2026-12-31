import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const inFX1b: ShaderToyData = {
    id: 'ldd3Dr',
    name: '♫ inFX.1b by patu',
    config: {
        Image: {
            code: image,
            iChannel0: 'cubemap/forest-blurred?wrap=repeat',
            iChannel1: 'music',
            iChannel2: 'texture/pebbles?filter=nearest',
        },
    },
};

export default inFX1b;
