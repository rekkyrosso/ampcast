export default interface Thumbnail {
    readonly url: string;
    readonly width: number;
    readonly height: number;
    readonly blob?: Blob;
}
