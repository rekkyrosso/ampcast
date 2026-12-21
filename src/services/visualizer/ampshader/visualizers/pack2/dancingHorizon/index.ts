import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const dancingHorizon: ShaderToyData = {
    id: 'XfdGD4',
    name: 'DancingHorizon by steinklo',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default dancingHorizon;
