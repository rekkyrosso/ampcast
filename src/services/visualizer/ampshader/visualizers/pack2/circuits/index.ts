import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const circuits: ShaderToyData = {
    id: 'XlX3Rj',
    name: 'Circuits by Kali',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
            iChannel1: 'texture/abstract-1?yFlip=false',
        },
    },
};

export default circuits;
