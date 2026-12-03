<script type="module">
  // Import the functions you need from the SDKs you need
  import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
  import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
  const firebaseConfig = {
    apiKey: "AIzaSyDFuClXvntcUXXDLW2VV5TPpzXSbCPz8iE",
    authDomain: "cita-de-u.firebaseapp.com",
    databaseURL: "https://cita-de-u-default-rtdb.firebaseio.com",
    projectId: "cita-de-u",
    storageBucket: "cita-de-u.firebasestorage.app",
    messagingSenderId: "371277734516",
    appId: "1:371277734516:web:e4c23e99a3e5e0f57e2721",
    measurementId: "G-MNGHTJ39SF"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const analytics = getAnalytics(app);
</script>
