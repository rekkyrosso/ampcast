import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const cheesySunset: ShaderToyData = {
    id: 'XsByDD',
    name: 'Cheesy Sunset by apazat',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default cheesySunset;
