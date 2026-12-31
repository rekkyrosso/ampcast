import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const musicVisualBarPro: ShaderToyData = {
    id: 'sXtSDS',
    name: 'music visual bar pro by beetom',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default musicVisualBarPro;
