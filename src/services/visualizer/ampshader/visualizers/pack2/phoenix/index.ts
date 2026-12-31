import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import image from './image.frag';

const phoenix: ShaderToyData = {
    id: '4tKBRm',
    name: 'Phoenix by P_Malin',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferB?filter=mipmap',
        },
    },
};

export default phoenix;
