import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const aaHideAndSeek: ShaderToyData = {
    id: '3cyfzm',
    name: 'AA - Hide and Seek by OneHung',
    opaque: true,
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
            iChannel1: 'cubemap/uffizi-gallery',
        },
    },
};

export default aaHideAndSeek;
