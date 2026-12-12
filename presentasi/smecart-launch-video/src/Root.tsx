import { Composition, Folder, Still } from "remotion";
import { Brand } from "./scenes/Brand";
import { Checkout } from "./scenes/Checkout";
import { Hook } from "./scenes/Hook";
import { Order } from "./scenes/Order";
import { Outlets } from "./scenes/Outlets";
import { Outro } from "./scenes/Outro";
import { Pickup } from "./scenes/Pickup";
import { ProductPhoto } from "./ProductPhoto";
import { SmeCartLaunch } from "./SmeCartLaunch";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SmeCartLaunch"
        component={SmeCartLaunch}
        durationInFrames={1187}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          school: "SMK Negeri 01 Dukuhturi",
          music: "music.mp3",
          musicStart: 0.44,
        }}
      />
      <Folder name="Scenes">
        <Composition id="Hook" component={Hook} durationInFrames={135} fps={30} width={1080} height={1920} />
        <Composition id="Brand" component={Brand} durationInFrames={120} fps={30} width={1080} height={1920} />
        <Composition id="Order" component={Order} durationInFrames={265} fps={30} width={1080} height={1920} />
        <Composition id="Checkout" component={Checkout} durationInFrames={280} fps={30} width={1080} height={1920} />
        <Composition id="Pickup" component={Pickup} durationInFrames={180} fps={30} width={1080} height={1920} />
        <Composition id="Outlets" component={Outlets} durationInFrames={165} fps={30} width={1080} height={1920} />
        <Composition
          id="Outro"
          component={Outro}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ school: "SMK Negeri 01 Dukuhturi" }}
        />
      </Folder>
      <Folder name="Assets">
        <Still
          id="ProductPhoto"
          component={ProductPhoto}
          width={800}
          height={800}
          defaultProps={{ icon: "coffee", tint: "#FDE68A", color: "#92400E" }}
        />
      </Folder>
    </>
  );
};
