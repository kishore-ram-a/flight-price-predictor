(() => {
  const CITY_CODES = {
    Delhi: "DEL",
    Mumbai: "BOM",
    Bangalore: "BLR",
    Kolkata: "CCU",
    Hyderabad: "HYD",
    Chennai: "MAA",
  };

  const STOP_LABELS = {
    "0": "Non-stop",
    "1": "1 Stop",
    "2": "2+ Stops",
  };

  const TIME_LABELS = {
    Early_Morning: "Early Morning",
    Morning: "Morning",
    Afternoon: "Afternoon",
    Evening: "Evening",
    Night: "Night",
    Late_Night: "Late Night",
  };

  const form = document.getElementById("predict-form");
  const fromSelect = document.getElementById("from-city");
  const toSelect = document.getElementById("to-city");
  const swapBtn = document.getElementById("swap-cities-btn");
  const airlineSelect = document.getElementById("airline");
  const depSelect = document.getElementById("dep-time");
  const arrSelect = document.getElementById("arr-time");

  const daysRange = document.getElementById("days-left-range");
  const daysNum = document.getElementById("days-left-num");

  const hoursInput = document.getElementById("duration-hours");
  const minutesInput = document.getElementById("duration-minutes");
  const durationSummary = document.getElementById("duration-summary");

  const submitBtn = document.getElementById("predict-btn");
  const btnText = submitBtn.querySelector(".btn-text");
  const errorBanner = document.getElementById("error-banner");

  // Boarding pass elements
  const bpFromCode = document.getElementById("bp-from-code");
  const bpFromName = document.getElementById("bp-from-name");
  const bpToCode = document.getElementById("bp-to-code");
  const bpToName = document.getElementById("bp-to-name");
  const bpClass = document.getElementById("bp-class");
  const bpAirline = document.getElementById("bp-airline");
  const bpStops = document.getElementById("bp-stops");
  const bpDuration = document.getElementById("bp-duration");
  const bpDays = document.getElementById("bp-days");
  const bpDep = document.getElementById("bp-dep");
  const bpArr = document.getElementById("bp-arr");
  const bpPrice = document.getElementById("bp-price");
  const bpEmptyNote = document.getElementById("bp-empty-note");

  function showError(message) {
    errorBanner.textContent = message;
    errorBanner.hidden = false;
  }

  function clearError() {
    errorBanner.textContent = "";
    errorBanner.hidden = true;
  }

  function getSelectedRadio(name) {
    const el = form.querySelector(`input[name="${name}"]:checked`);
    return el ? el.value : null;
  }

  function getTotalDurationMinutes() {
    const hrs = parseInt(hoursInput.value, 10);
    const mins = parseInt(minutesInput.value, 10);
    if (Number.isNaN(hrs) || Number.isNaN(mins)) return NaN;
    return hrs * 60 + mins;
  }

  function updateDurationSummary() {
    const hrs = parseInt(hoursInput.value, 10) || 0;
    const mins = parseInt(minutesInput.value, 10) || 0;
    const total = hrs * 60 + mins;
    durationSummary.textContent = `${total} mins total`;
    return { hrs, mins, total };
  }

  function updateBoardingPassPreview() {
    const origin = fromSelect.value;
    const dest = toSelect.value;
    const classVal = getSelectedRadio("Class");
    const stopVal = getSelectedRadio("stop");
    const daysVal = daysNum.value || "14";
    const { hrs, mins } = updateDurationSummary();

    bpFromCode.textContent = CITY_CODES[origin] || origin.slice(0, 3).toUpperCase();
    bpFromName.textContent = origin;
    bpToCode.textContent = CITY_CODES[dest] || dest.slice(0, 3).toUpperCase();
    bpToName.textContent = dest;

    bpClass.textContent = classVal === "1" ? "BUSINESS" : "ECONOMY";
    bpAirline.textContent = airlineSelect.value;
    bpStops.textContent = STOP_LABELS[stopVal] || "Non-stop";
    bpDuration.textContent = `${hrs}h ${mins}m`;
    bpDays.textContent = `${daysVal} ${Number(daysVal) === 1 ? "day" : "days"} left`;
    bpDep.textContent = TIME_LABELS[depSelect.value] || depSelect.value;
    bpArr.textContent = TIME_LABELS[arrSelect.value] || arrSelect.value;
  }

  // Swap cities
  swapBtn.addEventListener("click", () => {
    const prevFrom = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = prevFrom;
    swapBtn.classList.toggle("rotated");
    clearError();
    updateBoardingPassPreview();
  });

  // Sync slider <-> number input
  daysRange.addEventListener("input", () => {
    daysNum.value = daysRange.value;
    updateBoardingPassPreview();
  });

  daysNum.addEventListener("input", () => {
    let val = parseInt(daysNum.value, 10);
    if (!Number.isNaN(val)) {
      if (val < 1) val = 1;
      if (val > 49) val = 49;
      daysRange.value = val;
    }
    updateBoardingPassPreview();
  });

  daysNum.addEventListener("blur", () => {
    let val = parseInt(daysNum.value, 10);
    if (Number.isNaN(val) || val < 1) val = 1;
    if (val > 49) val = 49;
    daysNum.value = val;
    daysRange.value = val;
    updateBoardingPassPreview();
  });

  // Live boarding pass updates on input change
  [fromSelect, toSelect, airlineSelect, depSelect, arrSelect, hoursInput, minutesInput].forEach(
    (el) => {
      el.addEventListener("change", () => {
        clearError();
        updateBoardingPassPreview();
      });
      el.addEventListener("input", updateBoardingPassPreview);
    }
  );

  form.querySelectorAll('input[name="Class"], input[name="stop"]').forEach((radio) => {
    radio.addEventListener("change", updateBoardingPassPreview);
  });

  function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    submitBtn.classList.toggle("loading", isLoading);
    btnText.textContent = isLoading ? "Calculating Fare..." : "Predict Flight Fare";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();

    const origin = fromSelect.value;
    const destination = toSelect.value;
    if (origin === destination) {
      showError("Origin ('From') and destination ('To') cities must be different.");
      return;
    }

    const hrs = parseInt(hoursInput.value, 10);
    const mins = parseInt(minutesInput.value, 10);
    if (Number.isNaN(hrs) || hrs < 0 || hrs > 50) {
      showError("Flight duration hours must be between 0 and 50.");
      return;
    }
    if (Number.isNaN(mins) || mins < 0 || mins > 55 || mins % 5 !== 0) {
      showError("Flight duration minutes must be between 0 and 55 in steps of 5.");
      return;
    }

    const durationMin = getTotalDurationMinutes();
    if (Number.isNaN(durationMin) || durationMin < 30) {
      showError("Total flight duration must be at least 30 minutes.");
      return;
    }

    const daysLeft = parseInt(daysNum.value, 10);
    if (Number.isNaN(daysLeft) || daysLeft < 1 || daysLeft > 49) {
      showError("Days until departure must be between 1 and 49.");
      return;
    }

    const payload = {
      airline: airlineSelect.value,
      dep_time: depSelect.value,
      from: origin,
      stop: parseInt(getSelectedRadio("stop"), 10),
      arr_time: arrSelect.value,
      to: destination,
      Class: parseInt(getSelectedRadio("Class"), 10),
      days_left: daysLeft,
      duration_min: durationMin,
    };

    setLoading(true);
    try {
      const response = await fetch("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok) {
        showError(result.error || "Unable to predict flight fare. Please check your inputs.");
        return;
      }

      bpPrice.textContent = result.formatted_price;
      bpPrice.classList.remove("placeholder");
      bpEmptyNote.hidden = true;
      updateBoardingPassPreview();
    } catch (err) {
      showError("Network error while contacting the prediction service.");
    } finally {
      setLoading(false);
    }
  });

  // Initial preview sync
  updateBoardingPassPreview();
})();
