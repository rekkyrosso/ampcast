import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const c0re2: ShaderToyData = {
    id: 'scScRt',
    name: 'c0re#2 by spleenooname',
    cpuHeavy: true,
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA?filter=nearest',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA?filter=nearest',
        },
    },
};

export default c0re2;
