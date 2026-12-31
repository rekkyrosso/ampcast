import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const neonLightsTunnel: ShaderToyData = {
    id: 'cddSRM',
    name: '🎶 neon lights tunnel by wj',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default neonLightsTunnel;
