import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const itCameToParty: ShaderToyData = {
    id: 'sctXDM',
    name: 'It Came To Party - Reactive by PAEz',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default itCameToParty;
