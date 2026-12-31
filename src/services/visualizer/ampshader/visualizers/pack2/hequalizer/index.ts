import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const hequalizer: ShaderToyData = {
    id: 'MsByW1',
    name: 'Hequalizer by liamboone',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default hequalizer;
