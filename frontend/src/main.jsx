import React from "react";
import ReactDOM from "react-dom";
import "./index.css";
import App from "./App";
import { BrowserRouter as Router } from "react-router-dom";
import { ClerkProvider } from "@clerk/clerk-react";

import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min";
import "react-toastify/dist/ReactToastify.min.css";

const clerkPubKey = "YOUR_CLERK_PUBLISHABLE_KEY";

ReactDOM.render(
  <ClerkProvider publishableKey={clerkPubKey}>
    <Router>
      <App />
    </Router>
  </ClerkProvider>,
  document.getElementById("root")
);
