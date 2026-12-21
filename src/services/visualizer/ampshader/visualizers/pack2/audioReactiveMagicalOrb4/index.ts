import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const audioReactiveMagicalOrb4: ShaderToyData = {
    id: '3XSczm',
    name: 'Audio Reactive Magical Orb 4 by OneHung',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
            iChannel1: 'cubemap/uffizi-gallery',
        },
    },
};

export default audioReactiveMagicalOrb4;
