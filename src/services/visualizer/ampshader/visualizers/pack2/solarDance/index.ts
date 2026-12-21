import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const solarDance: ShaderToyData = {
    id: 'ldsXWH',
    name: 'solarDance [mod1] by entropynine',
    config: {
        Image: {
            code: image,
            iChannel0: 'texture/abstract-1?yFlip=false',
            iChannel1: 'music',
        },
    },
};

export default solarDance;
