import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const musicRoom: ShaderToyData = {
    id: '73SSWz',
    name: 'music room by nolascoin',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
            iChannel2: 'texture/rusty-metal',
        },
    },
};

export default musicRoom;
