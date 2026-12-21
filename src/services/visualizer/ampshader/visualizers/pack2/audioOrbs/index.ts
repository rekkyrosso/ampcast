import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const audioOrbs: ShaderToyData = {
    id: '7XXXzB',
    name: 'Audio orbs by ArthurTent',
    config: {
        Image: {
            code: image,
            iChannel1: 'cubemap/forest',
            iChannel2: 'music',
            iChannel3: 'cubemap/forest',
        },
    },
};

export default audioOrbs;
