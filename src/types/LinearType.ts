const enum LinearType {
    NonLinear = 0,
    OnDemand = NonLinear,
    Station = 1, // Radio/TV station/channel
    Unknown = 10,
    MusicTrack = 20, // Music track (or music video)
    Show = 30, // Radio/TV programme (no music metadata)
    Ad = 99, // Commercial break
    OffAir = -1,
}

export default LinearType;
