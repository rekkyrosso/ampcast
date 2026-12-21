import type {Observable} from 'rxjs';
import {BehaviorSubject} from 'rxjs';
import {AmpShaderVisualizer} from 'types/Visualizer';
import {shuffle} from 'utils';

const visualizers$ = new BehaviorSubject<readonly AmpShaderVisualizer[]>([]);

export function getVisualizers(): readonly AmpShaderVisualizer[] {
    return visualizers$.value;
}

export function observeVisualizers(): Observable<readonly AmpShaderVisualizer[]> {
    return visualizers$;
}

async function loadVisualizers(): Promise<void> {
    const presets = await Promise.all([loadPack1(), loadPack2()]);
    visualizers$.next(shuffle(presets.flat()));
}

async function loadPack1(): Promise<readonly AmpShaderVisualizer[]> {
    const {default: pack1} = await import(
        /* webpackChunkName: "ampshader-pack1" */
        /* webpackMode: "lazy-once" */
        './pack1'
    );
    return pack1;
}

async function loadPack2(): Promise<readonly AmpShaderVisualizer[]> {
    const {default: pack2} = await import(
        /* webpackChunkName: "ampshader-pack2" */
        /* webpackMode: "lazy-once" */
        './pack2'
    );
    return pack2;
}

loadVisualizers();
