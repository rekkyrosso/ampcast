import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const disco2000: ShaderToyData = {
    id: 'XstSRX',
    name: 'Disco 2000 by finalman',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
            iChannel1: 'texture/abstract-2',
        },
    },
};

export default disco2000;
