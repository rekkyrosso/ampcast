import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const auroraBorealis: ShaderToyData = {
    id: 'ldfGWf',
    name: 'Aurora Borealis by mi_ku',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
            iChannel1: 'texture/rgba-noise-medium?yFlip=false',
        },
    },
};

export default auroraBorealis;
