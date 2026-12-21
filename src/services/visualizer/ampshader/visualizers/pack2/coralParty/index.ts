import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import image from './image.frag';

const coralParty: ShaderToyData = {
    id: '7f3XWS',
    name: 'Coral Party by ArthurTent',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'music',
            iChannel1: 'BufferB',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default coralParty;
