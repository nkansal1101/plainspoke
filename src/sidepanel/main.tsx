// React ko sidepanel.html ke <div id="root"> mein chalu karta hai
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<App />);
