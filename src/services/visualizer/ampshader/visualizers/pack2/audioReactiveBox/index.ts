import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const audioReactiveBox: ShaderToyData = {
    id: '7fyGzw',
    name: '🎶 audio reactive box by wj',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default audioReactiveBox;
