import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import image from './image.frag';

const vdjEffectsMod: ShaderToyData = {
    id: 'f3jSDy',
    name: '🎶 VDJ effects mod by wj',
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel2: 'BufferA',
        },
        BufferB: {
            code: buffer_b,
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel1: 'BufferB',
            iChannel2: 'BufferA',
        },
    },
};

export default vdjEffectsMod;
