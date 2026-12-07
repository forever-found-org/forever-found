import { Link } from "react-router-dom";

const PLACEHOLDER =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><rect width='100%' height='100%' fill='%23eee'/></svg>";


function NGOcard({ id, image, name, location }) {
  // Prepend backend URL for images stored in /uploads
  const imageUrl =image && image.startsWith("http") ? image : PLACEHOLDER;

  return (
    <Link to={`/adopter-home/${id}/details`}>
      <div className="m-4 rounded-lg bg-white/80 border border-gray-300 shadow-md flex flex-col items-center hover:cursor-pointer transition hover:shadow-xl hover:scale-105">
        <div className="p-3 mt-4 mx-4 border bg-white/90 border-gray-300 flex justify-center rounded-md">
          <img
            className="w-40 h-40 object-cover rounded-md"
            src={imageUrl}
            alt={name}
            onError={(e) => {
              e.currentTarget.onerror = null; // avoid an infinite loop
              e.currentTarget.src = PLACEHOLDER;
            }}
          />
        </div>

        <div
          className="w-full mt-2 py-3 uppercase text-center"
          style={{ backgroundColor: "#D0F0C0" }}
        >
          <p className="text-xl font-bold font-serif">{name}</p>
        </div>

        <div
          className="text-center p-2 m-3"
          style={{ backgroundColor: "#E0F7FA" }}
        >
          <p className="font-serif">LOCATION: {location}</p>
        </div>
      </div>
    </Link>
  );
}

export default NGOcard;
