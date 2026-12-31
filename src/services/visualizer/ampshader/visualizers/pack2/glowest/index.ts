import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const glowest: ShaderToyData = {
    id: '33tcWH',
    name: 'Glowest (audio activated) by ArthurTent',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default glowest;
