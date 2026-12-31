import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const glassDNA: ShaderToyData = {
    id: 'N3yGWc',
    name: 'Glass DNA by kilja',
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default glassDNA;
