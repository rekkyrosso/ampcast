import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const breakthroughChrysanthemum: ShaderToyData = {
    id: 's3ySzz',
    name: 'Breakthrough Chrysanthemum by OneHung',
    cpuHeavy: true,
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default breakthroughChrysanthemum;
