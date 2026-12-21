import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const synthScopeV2: ShaderToyData = {
    id: 'scXBz4',
    name: 'SynthScope V2 by OneHung',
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

export default synthScopeV2;
